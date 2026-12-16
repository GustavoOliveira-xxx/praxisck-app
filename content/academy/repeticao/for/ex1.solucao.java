import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("n: ");
        int n = sc.nextInt();
        for (int i = n; i >= 1; i--) {   // desce até 1
            System.out.println(i);
        }
        System.out.println("Fogo!");     // fora do laço: uma vez só
    }
}
