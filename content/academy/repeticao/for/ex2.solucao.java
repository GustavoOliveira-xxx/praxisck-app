import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        System.out.print("Tabuada do: ");
        int n = sc.nextInt();
        for (int i = 1; i <= 10; i++) {          // <= para incluir o 10
            System.out.println(n + " x " + i + " = " + (n * i));
        }
    }
}
