import java.util.Scanner;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        int n = sc.nextInt();
        if (n % 2 == 0) {        // resto zero: par (vale para negativos)
            System.out.println("Par");
        } else {
            System.out.println("Ímpar");
        }
    }
}
